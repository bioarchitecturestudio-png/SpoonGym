# SpoonGym — Generative spoon generator

**Local-first, open-source generative spoon generator for woodcraft, TopoMesh refinement, structural bending analysis, and double-sequence 3-axis CNC fabrication.**

Built for woodworkers, product designers, makerspaces, luthiers, and CNC fabrication labs who want to move from an organic idea to **precision-registered 3-axis spoon machining** directly in the browser — with zero required API keys, zero token burn, and full local privacy, whether running a desktop `3018` garage router or an industrial VFD gantry.

> **License & Ecosystem:** **MIT Open Source** — free forever, with no paywalls, subscriptions, or cloud lock-in. Part of the open woodcraft and digital fabrication ecosystem. Organizations needing custom post-processors, bespoke CAD/CAM integrations, or engineering consulting can reach out via the in-app **Request Premium Service** form.

---

## Table of Contents
1. [Complete Feature Overview](#complete-feature-overview)
2. [Wood Structural Engineering Dataset](#wood-structural-engineering-dataset)
3. [Status of Development](#status-of-development)
4. [What It Gives to CNC Advanced Manufacturing](#what-it-gives-to-cnc-advanced-manufacturing)
5. [Double-Sequence 3-Axis Fabrication Workflow](#double-sequence-3-axis-fabrication-workflow)
6. [Export Formats](#export-formats)
7. [Tech Stack & Architecture](#tech-stack--architecture)
8. [Local Development](#local-development)
9. [Contributing](#contributing)

---

## Complete Feature Overview

### 1. Parametric 3D Sculpting & Fast Loft Engine
- **Continuous $C^1$ Cross-Section Loft:** Unified manifold mesh transition from the concave bowl through the ergonomic neck throat into the handle, with outward-facing CCW triangle winding and welded seam normals.
- **Direct 3D Control Handles:** Switch between `Orbit`, `Pull/Push` (elevation sculpting), and `Pinch` (width flare/taper) directly on the 3D model using pointer raycasting.
- **Subdividing Planes & Trimming:** Add, reposition, delete, pinch, flare, thicken, or trim (`Trim L` / `Trim R`) cross-sectional planes along the spoon spine.
- **Ghosted Bowl Concavity Cutter:** Toggleable ovoid cutter preview (`Cutter`) to inspect lip clearance and internal hollow depth.
- **Decision-Tree Parametric Assistant:** Guided generator modal to configure utensil ergonomics, proportions, handle profiles, and structural perforations (`Handle Customization` & `Holes Generator`).
- **Branching Action History Tree:** Transparent floating tree anchored over the viewport (`ROOT / BASE SPOON`) supporting non-destructive branches and instant rollback across sculpting, finish, and pattern states.
- **Guided Pipeline Hint Helper:** Step-by-step workflow hints moving users cleanly from base project generation through sculpting, patterning, stress validation, and CNC export.

### 2. Minimalist Ethereal Rendering & Live Acrylic Opacity Control
Single-pass analytical GLSL optical shaders paired with cached procedural PBR textures — engineered to run smoothly on both dedicated GPUs and software WebGL without multi-pass transmission stalls:
- **Crystal Frosted *(Default)*:** Ultra-minimalist warm stone-gray and muted terracotta mineral crystal shader with soft subsurface scattering, satin dual-lobe softbox specular highlights, micro-frosted grain, and dual-pass interior depth.
- **Terracotta Ghost:** Deeper smoky clay & gray-terracotta translucent phantom revealing internal bowl concavity and underside curves as overlapping ethereal volumes.
- **Hyper White:** Museum-glass alabaster optical shell with crisp silver-slate Fresnel rims and subtle elevation contour lines.
- **Acrylic Wood (`Wood PBR`):** Procedural `512×256` hardwood grain albedo, bump, and roughness maps (`Walnut`, `Cherry`, `Olivewood`, `Maple`, `Ash`, `Ebony`, `Beech`). At any opacity below `100%`, the spoon switches automatically into a **dual-pass clear-acrylic encased wood preview**, wrapping translucent wood grain inside a Fresnel glass ghost shell so interior thickness remains readable.
- **X-Ray Scan:** High-contrast radiograph exposing internal concavity, subdividing planes, and underside **Sequence B** CNC relief vectors simultaneously.
- **Additional Studio Finishes:** `Titanium`, `Clay`, `Strain Field` (live FEA heatmap), and `Wireframe`, paired with `Auto` / `Light` / `Dark` stage backdrop overrides and warm-cool harmonized gallery lighting.
- **Real-Time 60fps Opacity & Ghost Depth Controls:**
  - Always-accessible **Opacity** slider (`8%–100%`) directly inside the bottom dock header strip.
  - **Acrylic Opacity** and **Ghost Depth** sliders inside **Transparent Views** with live uniform updates (zero geometry rebuilds while dragging).
  - One-click presets: **Ghost** (`24%`), **Ethereal** (`46%`), **Frosted** (`62%`), **Acrylic** (`80%`), and **Solid** (`100%`).

### 3. Parametric Surface Patterning & 3D Vector Relief
Deterministic Mulberry32 PRNG (`seed`-driven) projects 2D carving paths onto curved 3D spoon surfaces using finite-difference normals:
- **Algorithms:** `Parallel` wave lines, `Diff Growth` organic coral meandering, `Topo Iso` nested silhouette contours, and `Hybrid`.
- **Zone Clipping & Rim Safety:** Target `Bowl`, `Handle`, or `Full` with configurable `Rim Inset`, `Spacing`, `Angle`, `Wave`, `Iso / Grow`, and `Width` sliders.
- **4 Single-Draw-Call 3D Styles:** `Ridges` (raised bevel ribbons), `Groove` (flush V-bit engraving), `Laser` (hairline wireframe), and `Nodes` (plunge cadence markers).
- **Double-Sequence Visualizers:** Toggle `Back` (mirrored Sequence B underside relief) and `Stock` (CNC billet wireframe with 4 asymmetric registration dowel pins).

### 4. Structural Stress Simulation & Section Bending Analytics
Euler-Bernoulli cantilever beam mechanics ($M(x)$, $I_{xx} = \frac{b \cdot t^3}{12}$, $Z = \frac{b \cdot t^2}{6}$) dynamically coupled to the selected hardwood species' elastic modulus ($E_L$) and modulus of rupture (MOR):
- **3D Heatmaps:** Switch between **Von Mises Stress**, **Signed Tension / Compression**, and **Safety Factor** across **Turbo**, **Thermal**, and **Signed** color ramps with 10 iso-stress contour bands and optional `Glass FEA` translucency.
- **Elastic Flex Preview:** Double-integrated curvature deflection $\delta(x) = \iint \frac{M}{E \cdot I}\,dx^2$ with visual exaggeration (`0×–25×`).
- **Floating Section Bending HUD:** Scrubbable longitudinal `σ(x)` & `M(x)` chart synced to a live 3D slicing ring, cross-section stress bowtie (`+σ_t` / `-σ_c`), neutral axis (`NA`), load vector arrow, and fulcrum/palm support markers.

### 5. Garage-to-Industry 3-Axis CNC Chipload Calculator
Accessible via the top-right **CNC** toggle chip:
- **Machine Presets:** `Desktop 3018 (0.3 kW)`, `Hobby Belt / Shapeoko (1.0 kW)`, `Prosumer Leadscrew / PrintNC (1.5 kW)`, and `Industrial 3-Axis VFD (3.0 kW)`.
- **Cutter Profiles:** `Ball Nose`, `Tapered Ball Nose`, `Upcut Spiral`, `Downcut Spiral`, `Compression`, and `60° V-Bit` with configurable diameter and flute count.
- **Live Machining Physics:**
  - **Nominal Chipload:** $f_z = \frac{F}{\text{RPM} \times z}$
  - **Radial & Axial Chip-Thinning Compensation:** $k_{ct}$ and effective chipsize $f_{z,\text{eff}} = f_z / k_{ct}$
  - **Ball-Nose Scallop Finish Height:** $h = R - \sqrt{R^2 - (a_e / 2)^2}$ (µm) with live grade (`Mirror`, `Fine Satin`, `Light Sanding`, `Coarse`)
  - **Material Removal Rate & Spindle Power Load:** $\text{MRR} = \frac{F \cdot a_e \cdot a_p}{1000}\text{ (cm}^3\text{/min)}$ and load % against species specific cutting energy
  - **Cycle Time Estimate:** Rough, semi-finish, and finish pass breakdown for both **Sequence A** and **Sequence B** (including flip/pin downtime)
- **Quality Status Gauge & Auto-Tune:** Instant feedback for `Rubbing / Burn Risk`, `Optimal Mirror Chip`, `Aggressive / Tear-Out`, and `Overload / Chatter Risk`, plus one-click **Auto** feed/RPM optimization.
- **3-Axis Progressive Toolpath Preview:** Toggleable 3D line-segment overlay displaying Stage 1 **Rough** Z-levels (amber), Stage 2 **Semi-Finish** waterlines (sky), and Stage 3 **Finish** scalloped raster paths (graphite/white) draped directly across the spoon.

### 6. Project Workspace, Library & Fabrication Aids
- **Starter Utensil Presets & Design Library:** Load, customize, duplicate, and save spoon variants locally with a structured **Design Log** and **Design History**.
- **QR Fabrication Card:** Generate scannable fabrication QR cards linking project specs to the physical shop floor.
- **Procedural PDF Plate Packs:** Seed-based multi-page A4 landscape PDF generator letting designers compare procedurally generated variants and print shop cards.
- **Multi-Language Ready (`i18n`):** Structured localization modules for interface extensibility.
- **Opening Studio Presentation:** Smooth hero framing and replayable camera intro animation (`Focus` button).

---

## Wood Structural Engineering Dataset

Kiln-dried (`~12% MC`) mechanical & CNC machinability benchmarks derived from USDA *Wood Handbook* data, live-linked to both the bending stress solver and the chipload calculator:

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

## Status of Development

> **Current Stage:** **Active Beta (`v0.x` Open Source Release)** — Core parametric modeling, ethereal optical rendering, surface patterning, structural FEA simulation, CNC chipload calculations, and 2-sequence vector exports are implemented, type-checked (`tsc --noEmit`), and compiling cleanly.

| Module | Status | Notes |
| :--- | :---: | :--- |
| **Parametric 3D Loft, Pull/Push & Pinch Sculpting** | Stable | Fast $C^1$ manifold engine with welded seam normals and live control nodes |
| **TopoMesh Density & Topology Refinement** | Stable | `− Density` / `+ Density` step controls (`24×12`–`240×96`), one-click `Refine Topology`, curvature-adaptive CDF ring packing, rim-locking Taubin fairing (`0×–6×`), pure quad-flow wireframe, iso-elevation contours, `Draft`/`Std`/`CNC High`/`Ultra` presets & live quad quality readout |
| **Edge Fillet / Chamfer & CNC Profiling Tabs** | Stable | Live rim roundover fillet & 45° chamfer shaping (`0–4 mm`), edge crease highlight, configurable `rectangular` / `ramped_3d` holding tabs (`2–8` tabs, width, height, shift) with 3D bridge markers |
| **Subdividing Planes & Concavity Cutter** | Stable | Cut, trim, pinch, flare, and cavity visualization |
| **Crystal Frosted, Terracotta Ghost, Hyper White & X-Ray Shaders** | Stable | Gray-terracotta mineral shading, subsurface scatter, dual-pass depth |
| **Live Opacity, Ghost Depth & Acrylic Wood Preview** | Stable | Zero-rebuild 60fps shader uniforms + acrylic ghost shell overlay |
| **Surface Patterning & Animated Diff Growth** | Stable | Seeded PRNG, step playback, density/rate/expansion zones, 4 single-draw-call styles |
| **Transparent Movable Action History Tree** | Stable | Floating customizable window (tint, opacity, frame toggle, collapse, saved position) |
| **3D Leader Annotations & Volume Metrics** | Stable | Live SVG callouts for volume, mass, area, stock waste, bowl mL & sanitized custom pins |
| **Stress Simulation Heatmap & Section Bending HUD** | Stable | Euler-Bernoulli solver with live cross-section bowtie & iso-stress bands |
| **Unified Matte Minimal UI & Quick Guide** | Stable | Consistent cotton-paper borderless drawers/modals, consolidated **Stress & Grain** hub (with live **Grain Stress** toggle kept directly on the default wood view), simplified `Tools` menu & 4-step **Quick Guide** (`?`) |
| **Grain-Angle Strength Optimizer (Hankinson)** | Stable | Live `-45°..+45°` 3D wood fiber overlay and direct wood-render bending stress heatmap synced to anisotropic $E(\theta)$ and $\text{MOR}(\theta)$ |
| **8-Species Wood Structural Dataset** | Stable | USDA *Wood Handbook* kiln-dried values synced to FEA & CNC calculator |
| **3-Axis CNC Chipload Calculator & G-Code Preview Overlay** | Stable | GRBL, Mach3 (`.tap`), MASSO, LinuxCNC (`.ngc`), and Marlin (`.gcode`) output; `G54`–`G59` active & batch multi-origin export with `M0` pauses, per-origin dwell & simulated spindle ramps; `Raster`/`Cross`/`Contour`; `M8` dust collector & stock-matched fixture clamps |
| **Mach3 Layer-by-Layer Trace, Collision Checker & External Import** | Stable | Translucent Z-slice plane, isolated/stacked layer stepper, external `.tap`/`.nc`/`.ngc`/`.gcode` parser (`G20`/`G91`/`G2`/`G3`), stickout-aware clamp-style collision checks, real-time 3D keep-out warning banner, one-click **Auto-Avoid Clamps**, floating Mach3 DRO with live feed override (`50%–150%`) & `npm run test:gcode` |
| **Cockpit Multi-Origin Bay, Custom Bits & Safety Gate** | Stable | `Design`/`Inspect`/`Sim` focus presets, clickable & draggable `G54`–`G59` stock array with T-slot grid snapping (`5/10 mm`; `Shift` free), Custom CNC Bits library with stickout & JSON import/export, clickable virtual table tools, floating Telemetry (with live tool deflection & thin-wall alerts), permanent Section View, live Safety interlocks & pre-flight export gate with override |
| **Smart Virtual Woodcraft Studio Context** | Stable | Procedural atelier workbench stage, USDA Hailwood-Horrobin EMC climate model, radial/tangential wood movement, and archetype craft alerts |
| **Animated Subtractive Cutting Simulation** | Stable | Heightfield wood removal (`Solid`/`X-Ray`/`Ghost`) with cavity AO, chip spray & live removed cm³ |
| **Local Zero-Token Fabrication Advisor** | Stable | 100% offline deterministic woodcraft/CNC checks, one-click fixes & PII-redacted compact agent brief |
| **Security & Privacy Hardening** | Stable | Size-capped safe JSON import with prototype-key stripping, plain-text annotation sanitization & zero hardcoded personal contact records |
| **Watertight STL / OBJ / 3MF & CNC Shop Pack Export** | Stable | Binary STL, OBJ (welded normals + relief), 3MF w/ wood color & bundled `.zip` shop pack |
| **Double-Sequence SVG, R12 DXF & Procedural PDF Export** | Stable | Ready for Easel, Carbide Create, LightBurn, VCarve, and Fusion 360 |
| **JSON Project Save / Local Library / QR Fabrication Cards** | Stable | Browser-local persistence; no cloud lock-in |
| **Community Wood Library JSON Import** | Planned | Crowdsourced species libraries via GitHub PRs |

*Note: Some auxiliary studio modules (e.g., workspace/admin templates and request inquiry flows) are present as optional UI scaffolds and do not impose licensing fees or lock any core local modeling/CAM features.*

---

## What It Gives to CNC Advanced Manufacturing

1. **Unlocks Double-Sequence 3-Axis Organic Machining:** Most entry-level and mid-range CNC shops struggle to flip-mill doubly curved organic objects without expensive 4th/5th-axis hardware. Every export embeds asymmetric registration pin holes (`PIN-1` to `PIN-4`) and mirrored **Sequence A / Sequence B** geometry so any standard 3-axis router can carve refined spoons from solid hardwood billets with sub-0.1 mm alignment.
2. **Closes the Gap Between Design, Mechanics, and Tooling:** Traditional workflows scatter spoon creation across a NURBS modeler, a separate FEA solver, a spreadsheet for speeds-and-feeds, and a CAM package. Here, changing neck thickness instantly updates **3D surface geometry**, **Euler-Bernoulli bending stress & deflection**, **carved vector patterns**, **cycle time**, and **safe cutting feed rates** in one unified browser environment.
3. **Makes Chipsize Science Accessible to Every Garage Machine:** Woodworkers frequently ruin blanks or snap micro-bits through tool rubbing (burning high-sensitivity Maple/Cherry/Ebony) or excessive bite (tear-out in interlocking Olivewood). Translating **machine rigidity + bit geometry + RPM + feed + species energy** into an intuitive live chipsize gauge, scallop µm finish grade, and **Auto-Tune** button brings industrial CAM discipline to `3018` hobbyists and small artisan studios alike.
4. **Zero-Install Parametric Mass Customization:** Seed-driven vector patterning and procedural PDF variant packs let small-batch manufacturers, culinary studios, and hospitality brands generate families of structurally verified, one-of-a-kind carved utensils rapidly — without rebuilding CAD files by hand.
5. **Open-Source Foundation for Education & R&D:** Released under MIT with clean TypeScript modules (`geometry/`, `analysis/`, `materials/`, `shaders/`, `export/`), the codebase serves as a transparent reference for universities, FabLabs, vocational carpentry programs, and CAM researchers building specialized subtractive design tools.
6. **Lightweight Optical Pre-Visualization:** Ethereal frosted acrylic, gray-terracotta ghost, and dual-pass **Acrylic Wood** views let engineers inspect internal wall thickness, concavity symmetry, back-face relief alignment, and toolpath clearance before committing a single minute of spindle time or wasting prized hardwood stock.

---

## Double-Sequence 3-Axis Fabrication Workflow

1. **Prepare Stock:** Mount a kiln-dried rectangular hardwood blank matching the displayed `Stock` billet dimensions.
2. **Sequence A (Top Face):** Drill 4 asymmetric dowel pin holes (`REG_PINS`), rough and finish the concave bowl cavity (Stages 1–3 from the CNC calculator), engrave surface reliefs (`SEQ_A_PARALLEL`, `SEQ_A_CONTOUR_ISO`, `SEQ_A_DIFF_GROWTH`), and score the perimeter (`SEQ_A_CUT`).
3. **Flip Around Y-Axis:** Re-seat the stock onto the spoilboard registration pins for repeatable flip alignment.
4. **Sequence B (Back Face):** Carve the ergonomic underside spine relief and execute the final cutout pass (`SEQ_B_CUT`) leaving light holding tabs.
5. **Post-Process:** Release tabs, refine lightly starting at the species-recommended grit shown in the **Wood Data Sets** tab, and finish with food-safe oil/wax.

---

## Export Formats
- **Binary STL (`.stl`):** IEEE-754 little-endian watertight mesh in millimeter Z-Up CAD coordinates ready for Fusion 360, VCarve, and 3D printers.
- **Wavefront OBJ (`.obj`):** Smooth welded normals, UVs, and optional separate `pattern_relief` object layer for Blender, Rhino, and CAM software.
- **3MF Archive (`.3mf`):** OPC-compliant millimeter container with embedded hardwood color metadata for PrusaSlicer, Bambu Studio, and Cura.
- **CNC Shop Pack (`.zip`):** Single-click bundle containing STL + OBJ + 3MF + Seq A/B metric `.nc` G-code + double-sequence SVG/DXF sheets + complete `SETUP_SHEET.txt` (material, grain-angle Hankinson strength, chipload, feeds, RPM, stock dimensions, and waste metrics).
- **Metric 3-Axis G-Code (`.nc`):** Direct GRBL / LinuxCNC Sequence A (top bowl) and Sequence B (flipped underside relief) programs with holding tabs and safe retracts.
- **SVG (Double-Sequence CNC):** Layered 2D vector sheet ready for Easel, Carbide Create, LightBurn, or Fusion 360.
- **DXF (R12 ASCII):** Standard CAD layers — `STOCK_BLOCK`, `REG_PINS`, `SEQ_A_CUT`, `SEQ_A_PARALLEL`, `SEQ_A_CONTOUR_ISO`, `SEQ_A_DIFF_GROWTH`, and `SEQ_B_CUT`.
- **Procedural PDF Plate Pack:** Deterministic seed-driven multi-page A4 landscape comparison and shop archive sheets (via `jsPDF`).
- **JSON Project State:** Full parametric snapshot for local backup, sharing, and reproducibility.

---

## Tech Stack & Architecture
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Zustand, Lucide Icons, Motion, Recharts
- **3D Rendering:** Three.js `r186` (analytical GLSL optical/acrylic/FEA shaders, procedural PBR CanvasTextures, `RoomEnvironment` PMREM reflections, coalesced on-demand rendering)
- **Export & Utilities:** `jsPDF`, `jszip`, `qrcode`, `zod`
- **Core Modules:**
  - `src/geometry/sculptMeshEngine.ts` — Manifold $C^1$ spoon loft, curvature-adaptive TopoMesh CDF, density step helpers, rim-locking Taubin fairing, edge fillet/chamfer & welded seam normals
  - `src/geometry/topoMeshOverlay3D.ts` — Pure quad-flow wireframe overlay, triangle-plane iso-elevation contours & sharp edge seam detector
  - `src/geometry/surfacePatternEngine.ts` — Deterministic Mulberry32 parallel / growth / iso-contour generator
  - `src/geometry/patternMeshBuilder.ts` — Single-draw-call merged 3D ridges, grooves, laser wire, plunge dots & CNC stock cage
  - `src/geometry/studioMaterials.ts` — Procedural hardwood albedo/bump/roughness & stage calibration textures
  - `src/shaders/hyperWhiteShaders.ts` — Crystal Frosted, Terracotta Ghost, Hyper White, X-Ray & Acrylic Ghost overlay shaders
  - `src/analysis/pressureAnalysisEngine.ts` — Cantilever beam bending moments, perforations & safety factors
  - `src/analysis/stressField3D.ts` — Fiber bending stress, shear, elastic deflection & color ramps
  - `src/geometry/stressHeatmap3D.ts` — Iso-stress contour shader, flex preview, 3D load/fulcrum overlays & section ring
  - `src/geometry/grainFlow3D.ts` — Live Hankinson anisotropic wood grain fiber overlay & bending retention solver
  - `src/materials/woodStructuralDataset.ts` — 8-species anisotropic hardwood mechanical & machinability dataset
  - `src/analysis/cncMachiningCalculator.ts` — Chipload, chip thinning, scallop height, MRR/power, Auto-Tune & progressive 3-axis toolpath builder
  - `src/analysis/gcodeToolpathEngine.ts` — Metric GRBL/LinuxCNC `.nc` generator with configurable profiling holding tabs
  - `src/geometry/gcodePreview3D.ts` — 3D G-code toolpath & holding-tab bridge preview overlay
  - `src/geometry/cncCuttingSim3D.ts` — Animated subtractive wood removal heightfield simulation with cavity AO & chip particles
  - `src/analysis/localFabricationAdvisor.ts` — 100% local, zero-token deterministic advisor & redacted agent brief generator
  - `src/utils/securitySanitizer.ts` — Safe JSON import parser, prototype-pollution stripper, URL & plain-text sanitizers
  - `src/export/mesh3DExportEngine.ts` — Binary STL, Wavefront OBJ, 3MF & CNC Shop Pack ZIP exporters
  - `src/export/exportEngine.ts` — SVG, layered R12 DXF & JSON exporters
  - `src/export/proceduralPdfGenerator.ts` — Seed-driven multi-page PDF plate generator
  - `src/components/viewport/ThreeDStudioViewport.tsx` — Unified WebGL viewport, live opacity controls, TopoMesh & Tabs dock, and auto-arranged HUDs
  - `src/components/common/CncWoodcraftHUD.tsx` — Floating CNC chipload calculator & wood dataset HUD
  - `src/components/common/GcodePreviewOverlayHUD.tsx` — Floating 3-axis G-code & cutting simulation HUD
  - `src/components/common/LocalFabricationAssistantHUD.tsx` — Offline zero-API-key woodcraft & CNC advisor HUD
  - `src/components/common/SectionBendingAnalyticsHUD.tsx` — Floating bending curve, grain-angle & cross-section stress inspector
  - `src/components/common/ActionHistoryTreeHUD.tsx` — Transparent floating branching history tree

---

## Keyboard Shortcuts

| Keys | Action |
| :--- | :--- |
| `1` / `2` / `3` / `4` | Switch camera to Iso, Top, Side, or Front |
| `O` / `P` / `N` | Switch sculpt tool to Orbit, Pull/Push, or Pinch |
| `W` | Toggle Hankinson **Grain Stress** overlay on wood render |
| `S` | Toggle permanent **Section View** HUD |
| `H` | Collapse or expand the bottom control dock |
| `?` | Open or close the 4-step **Quick Guide** & shortcut sheet |

*Shortcuts are automatically ignored when typing inside input fields or holding Ctrl/Cmd/Alt.*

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
Pull requests, new hardwood species benchmarks, GRBL/LinuxCNC/Masso post-processor modules, STL/STEP exporters, and UX refinements are warmly welcome under the **MIT License**.

For collaborations, educational partnerships, or custom industrial CAD/CAM deployments of **SpoonGym — Generative spoon generator**, use the in-app **Request Premium Service** form or open an issue on GitHub.

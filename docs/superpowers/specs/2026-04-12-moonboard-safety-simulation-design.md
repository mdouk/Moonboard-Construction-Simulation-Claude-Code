# MoonBoard Safety Calculator — Design Specification (Revised)

## Overview

A localhost web application that evaluates the structural adequacy of Mini and Standard MoonBoard constructions using quasi-static structural analysis. Targets DIY climbers building at home who need trustworthy guidance before construction.

**Framing:** This is a structural calculator, not a physics simulation. It applies equivalent static loads (including a dynamic amplification factor) to a well-defined beam model and checks capacities against Eurocode-derived allowable values.

## Architecture

**Monolithic SPA** — Single Vite + React application with clear module boundaries. No backend server. Analysis runs in a Web Worker for UI responsiveness.

**Tech Stack:**
- **Bundler:** Vite
- **Framework:** React 18+ with TypeScript (strict mode)
- **3D Rendering:** @react-three/fiber + @react-three/drei
- **State Management:** Zustand with persist middleware (localStorage)
- **Analysis Engine:** Pure TypeScript in a Web Worker
- **i18n:** i18next with react-i18next
- **Styling:** Tailwind CSS (via @tailwindcss/vite)
- **Validation:** Zod
- **Testing:** Vitest + jsdom

## Data Flow

```
User Input (sidebar)
    ↓
Zustand Store (raw independent params only — NO derived values)
    ↓ (subscribe: physics-affecting fields only)
Web Worker
    ↓
┌──────────────────────────────────────────────────────┐
│  1. validateInput(input)                             │
│  2. deriveGeometry(input) → DerivedGeometry          │
│  3. generateLoadCases(geometry, input) → LoadCase[]  │
│  4. analyzeBeam(geometry, loadCase, material)        │  × each case
│  5. checkConnections(beamReactions, input) [advisory]│
│  6. computeSafetyFactors(beamResults, connResults)   │
│  7. generateRecommendations(governing failure)       │
└──────────────────────────────────────────────────────┘
    ↓
SimulationResult (with governing load case identified)
    ↓
┌────────────┬────────────────┐
│  3D View   │  Results Panel  │
│ (consumes  │  (beam SF main, │
│  DerivedGeometry)  connection advisory) │
└────────────┴────────────────┘
```

**Key data flow rules:**
- Only physics-affecting fields trigger recomputation (not language/unit changes)
- Worker receives a plain config snapshot with a request ID
- Worker responses with stale request IDs are discarded
- DerivedGeometry is computed once and shared between solver and 3D view

## Structural Model

### Support Conditions

MoonBoard beams are supported at **both ends**:
- **Top (ceiling):** Fixed to ceiling via fasteners
- **Bottom (kickboard):** Rests on kickboard, laterally restrained

The support condition depends on connection type:

| Ceiling Mount | Model | Rationale |
|---|---|---|
| through_bolt | **Fixed-Pinned** | Through-bolt resists moment at ceiling |
| bolt / lag_screw | **Pinned-Pinned** | Lag screws and standard bolts cannot resist significant moment |

The kickboard connection is always modeled as **pinned** (resists shear, not moment).

### Loading

For a wall at overhang angle θ from vertical, with design load P = W × g × DLF:
- **Transverse to beam (causes bending):** P_t = P × sin(θ)
- **Axial along beam (compression):** P_a = P × cos(θ) — negligible for buckling (SF > 100 for typical sizes)

### Beam Formulas — Fixed-Pinned

For uniformly distributed transverse load w (N/mm):
- R_ceiling = 5wL/8
- R_kickboard = 3wL/8
- M_max at ceiling = wL²/8
- M_max in span = 9wL²/128 (at 5L/8 from ceiling)
- δ_max ≈ wL⁴/(185EI)

For point load P_t at distance 'a' from ceiling (b = L − a):
- R_ceiling = P_t·b²·(3L−b) / (2L³)
- R_kickboard = P_t·a·(3L²−a²) / (2L³)
- M_ceiling = P_t·a·b² / (2L²)

### Beam Formulas — Pinned-Pinned

For uniformly distributed transverse load w:
- R_ceiling = R_kickboard = wL/2
- M_max at midspan = wL²/8
- δ_max = 5wL⁴/(384EI)

For point load P_t at distance 'a' from ceiling (b = L − a):
- R_ceiling = P_t·b/L
- R_kickboard = P_t·a/L
- M_max = P_t·a·b/L (at load position)

### Load Cases

Two load cases are evaluated. The governing case (lowest safety factor) drives the result.

1. **Distributed:** Climber weight spread across all beams as equivalent UDL
   - w = (P × sin(θ)) / (n_beams × L)

2. **Single-Beam Worst Case:** Full design load on one beam as point load at worst position
   - For fixed-pinned: worst position for max ceiling moment at a = L/3
   - For pinned-pinned: worst position at midspan a = L/2

### DerivedGeometry

Computed from raw inputs. Single source of truth consumed by both solver and 3D view.

```typescript
interface DerivedGeometry {
  beamLength: number;           // mm — (ceilingHeight - kickboardHeight) / cos(θ)
  wallHeight: number;           // mm — ceilingHeight - kickboardHeight (vertical span)
  supportCondition: 'fixed-pinned' | 'pinned-pinned';
  transverseLoadFactor: number; // sin(θ)
  axialLoadFactor: number;      // cos(θ)
  beamPositions: { index: number; xOffset: number }[];
}
```

## UI Layout

Three-panel responsive layout:

- **Left Sidebar (~28% width):** Parameter controls
  - Preset selector (Mini MoonBoard 40°, Standard 25°, Standard 40°, Custom)
  - Beam configuration (count, dimensions, spacing)
  - Geometry (ceiling height, tilt angle, kickboard height, wall width)
  - Material selector (dropdown with presets)
  - Connection configuration (mount type, bolt count/size)
  - Load parameters (climber weight slider, dynamic multiplier)
  - Language toggle (EL/EN/DE) and unit toggle (mm-kg / in-lbs) at bottom

- **Right Top Panel (~66% height):** 3D structural viewport
  - Rotatable, zoomable, pannable (OrbitControls)
  - View presets: Front, Side, Top, Isometric, Reset
  - Color-coded beams (green/yellow/red by safety factor)
  - Connection point indicators
  - Hover tooltips per beam (stress, safety factor)

- **Right Bottom Panel (~33% height):** Analysis results
  - **Beam Safety Score** (0-100, color-coded bar) — MAIN indicator
  - **Connection Adequacy** — labeled "Advisory" with explicit assumptions
  - Governing load case identified
  - Safety factor (numeric)
  - Max stress vs allowable stress
  - Max deflection
  - Failure mode warnings (ranked by criticality)
  - Recommendations (sorted by impact)

- **Responsive:** On narrow screens, sidebar collapses to a top drawer.

## Analysis Engine

### Input Model

```typescript
interface SimulationInput {
  beamCount: number;           // 2-8
  beamWidth: number;           // mm
  beamHeight: number;          // mm
  beamSpacing: number;         // mm
  ceilingHeight: number;       // mm (floor to ceiling)
  wallTiltAngle: number;       // degrees from vertical (25° or 40°)
  kickboardHeight: number;     // mm
  wallWidth: number;           // mm
  material: MaterialProperties;
  ceilingMountType: CeilingMountType;
  ceilingMountCount: number;   // per beam
  ceilingMountDiameter: number; // mm
  kickboardMountType: KickboardMountType;
  climberWeight: number;       // kg
  dynamicMultiplier: number;   // 1.0-3.0
}
```

**Note:** `wallHeight` is NOT stored. It is derived as `ceilingHeight - kickboardHeight` inside `deriveGeometry()`.

### 7-Step Analysis Pipeline

1. **Input Validation** — Zod schema rejects impossible geometry (negative values, spacing > wallWidth, angle outside 15-50°, etc.)

2. **Geometry Derivation** — Compute `DerivedGeometry`: beam length, support condition, beam positions, load factors. This is the shared model for solver and 3D view.

3. **Load Case Generation** — Two cases: distributed UDL and single-beam worst-case point load. Both include dynamic multiplier as equivalent static factor.

4. **Beam Analysis** — Per load case, per beam: bending stress, shear stress, deflection using the correct beam model (fixed-pinned or pinned-pinned based on ceiling mount type). Returns reactions at both supports.

5. **Connection Check (Advisory)** — Uses reactions from beam analysis as demand. Checks bolt shear, lag screw pullout, bearing. Clearly states assumptions (embed depth = 80mm, bolt grade 4.6, etc.). Does NOT override beam safety score.

6. **Safety Factor Calculation:**
   - SF_bending = σ_allowable / σ_actual (governing case)
   - SF_shear = τ_allowable / τ_actual (governing case)
   - SF_deflection = δ_limit / δ_actual (L/240 for serviceability)
   - SF_beam_overall = min(all beam safety factors) → drives main score
   - SF_connection = min(connection factors) → advisory only
   - Governing load case = whichever gives lowest SF_beam_overall

7. **Recommendations Engine** — Targets the governing failure mode in the governing load case.

### Output Model

```typescript
interface SimulationResult {
  overallSafetyFactor: number;      // Min beam SF across governing case
  safetyScore: number;               // 0-100 (from beam analysis only)
  status: SafetyStatus;
  governingLoadCase: 'distributed' | 'single_beam_worst';
  beamResults: BeamResult[];         // From governing case
  connectionAdvisory: {              // Separate, clearly labeled
    ceiling: ConnectionResult;
    kickboard: ConnectionResult;
    assumptions: string[];           // i18n keys for stated assumptions
  };
  failureModes: FailureMode[];
  recommendations: Recommendation[];
  stressDistribution: StressMap;
  geometry: DerivedGeometry;         // For 3D view consumption
}
```

### Material Database

| Material | E (MPa) | σ_allow (MPa) | τ_allow (MPa) | Density (kg/m³) |
|----------|---------|----------------|----------------|-----------------|
| Softwood (Pine/Spruce) ★ | 11,000 | 10 | 1.5 | 450 |
| Hardwood (Oak) | 12,500 | 14 | 2.5 | 700 |
| LVL (Laminated Veneer) | 14,000 | 20 | 3.0 | 580 |
| Plywood (Structural) | 10,000 | 8 | 2.0 | 550 |
| Steel (Structural Tube) | 200,000 | 250 | 145 | 7,850 |
| Steel (Angle Iron) | 200,000 | 250 | 145 | 7,850 |

★ Default material. Wood values per Eurocode 5. Steel values per Eurocode 3.

### Connection Analysis — Advisory Scope

The connection check uses these hardcoded assumptions (clearly displayed in UI):

| Parameter | Assumed Value | Rationale |
|---|---|---|
| Bolt grade | 4.6 (160 MPa shear) | Conservative, common hardware-store bolt |
| Lag screw embed depth | 80mm | Typical for structural lag into joist |
| Substrate | Same as beam material | Ceiling substrate unknown — user responsible |
| Edge distance | Adequate (≥ 4d) | No geometry check for edge/spacing |
| Angle bracket capacity | 15,000 N rated | Generic steel angle bracket |
| Kickboard fastener diameter | 8mm | Typical |
| Kickboard fasteners per beam | 2 | Standard practice |

**These assumptions mean the connection advisory should NOT be treated as authoritative.** The UI must clearly communicate this.

## 3D Visualization (v1 — Structural View Only)

### Features
- Geometric beam representations with color-coded stress (green → yellow → red)
- Connection point indicators at ceiling & kickboard mounts (colored spheres)
- Kickboard panel
- Floor and ceiling planes for spatial reference
- Stress gradient along beam length (concentration depends on support model)
- Dimension annotations (angle, heights)

### Camera & Interaction
- OrbitControls: drag to rotate, scroll to zoom, right-drag to pan
- Preset viewpoints: Front, Side, Top, Isometric (no animation — instant switch)
- Reset button: return to default isometric view
- Hover info: beam tooltip with individual stress/SF values
- Canvas resizes with panel

### Consuming DerivedGeometry
The 3D view receives `DerivedGeometry` from the simulation result and uses it directly for positioning. It does NOT re-derive beam positions or angles from raw inputs.

## Presets

### Mini MoonBoard 40°
- Ceiling Height: 2020mm, Width: 2440mm, Tilt: 40°
- Kickboard: 150mm
- Beams: 4× (45×95mm), spacing: 813mm

### Standard MoonBoard 40°
- Ceiling Height: 3150mm, Width: 2440mm, Tilt: 40°
- Kickboard: 370mm
- Beams: 4× (45×95mm), spacing: 813mm

### Standard MoonBoard 25°
- Ceiling Height: 3700mm, Width: 2440mm, Tilt: 25°
- Kickboard: 370mm
- Beams: 4× (45×95mm), spacing: 813mm

## Internationalization

- Languages: Greek (default), English, German
- i18next with JSON translation files
- Dynamic switching without page reload
- All UI labels, tooltips, recommendations, error messages, and assumption disclaimers translatable

## Units System

- Metric (default): mm, kg, MPa, N
- Imperial: inches, lbs, psi, lbf
- Automatic conversion between systems
- Stored preference persisted in localStorage
- Unit/language changes do NOT trigger recomputation

## Data Persistence

- Zustand persist middleware → localStorage
- Auto-save parameter state on change
- Auto-restore last session on startup
- No server-side storage needed
- Only raw independent inputs persisted (no derived values)

## Input Validation

Zod schema rejects:
- Negative or zero dimensions
- beamSpacing × (beamCount − 1) > wallWidth
- wallTiltAngle outside 15-50°
- kickboardHeight >= ceilingHeight
- climberWeight outside 30-200 kg
- dynamicMultiplier outside 1.0-4.0
- beamCount outside 2-8

Validation errors displayed inline in sidebar (field-level, not modal).

## Worker Protocol

```typescript
interface WorkerRequest {
  type: 'simulate';
  requestId: number;    // Incrementing counter
  input: SimulationInput;
}

interface WorkerSuccessResponse {
  type: 'result';
  requestId: number;    // Echo back for stale detection
  result: SimulationResult;
}

interface WorkerErrorResponse {
  type: 'error';
  requestId: number;
  message: string;
}
```

## Module Structure

```
src/
├── simulation/           # Pure math — no UI dependencies
│   ├── types.ts
│   ├── validation.ts     # Zod schema
│   ├── geometry.ts       # deriveGeometry()
│   ├── load-cases.ts     # generateLoadCases()
│   ├── beam-analysis.ts  # Fixed-pinned + pinned-pinned solvers
│   ├── connection-analysis.ts  # Advisory check
│   ├── safety-factors.ts
│   ├── recommendations.ts
│   ├── materials.ts
│   ├── worker.ts
│   └── __tests__/
├── 3d/                   # Three.js rendering
│   ├── Scene.tsx
│   ├── StructuralView.tsx  # Consumes DerivedGeometry
│   └── ViewControls.tsx
├── ui/                   # React components
│   ├── Sidebar.tsx
│   ├── ResultsPanel.tsx
│   ├── PresetSelector.tsx
│   ├── LanguageToggle.tsx
│   └── UnitToggle.tsx
├── store/                # Zustand state
│   ├── parameters.ts
│   └── simulation.ts
├── i18n/                 # Translations
│   ├── el.json
│   ├── en.json
│   ├── de.json
│   └── index.ts
├── utils/
│   └── unit-conversion.ts
├── App.tsx
└── main.tsx
```

## Performance Targets

- Analysis recompute: < 100ms for 2 load cases × 8 beams
- 3D render: 60fps with 4-8 beams
- Input debounce: 150ms (physics-affecting fields only)
- First meaningful paint: < 2 seconds

## Safety Score Mapping

Derived from beam analysis overall safety factor (governing case):
- **SF ≥ 3.0** → Score 90-100 (green, "Safe")
- **SF 2.0-3.0** → Score 70-89 (green, "Safe")
- **SF 1.5-2.0** → Score 50-69 (yellow, "Marginal — consider improvements")
- **SF 1.0-1.5** → Score 25-49 (orange, "Unsafe — modifications required")
- **SF < 1.0** → Score 0-24 (red, "Failure expected — do not build")

## Out of Scope (v1)

- Realistic 3D view (Phase 2)
- Force arrows and deformation overlays (Phase 2)
- kickboard_buckling analysis (needs more inputs for credibility)
- PDF report export
- JSON config import/export
- Multiple simultaneous load scenarios
- Cloud deployment
- Additional materials beyond the 6 listed
- Axial buckling check (SF > 100 for all practical MoonBoard sizes)
